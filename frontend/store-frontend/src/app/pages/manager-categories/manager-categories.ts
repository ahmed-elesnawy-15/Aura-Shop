import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Category, CategoryService } from '../../services/category';
import { TranslatePipe } from '../../shared/translate.pipe';
import { LanguageSwitcher } from '../../shared/language-switcher';
import { LanguageService } from '../../services/language';

@Component({
  selector: 'app-manager-categories',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe, LanguageSwitcher],
  templateUrl: './manager-categories.html',
  styleUrl: './manager-categories.css',
})
export class ManagerCategories implements OnInit {
  categories: Category[] = [];
  loading = true;
  errorMessage = '';
  successMessage = '';

  newCategory = {
    name: '',
    description: '',
  };

  editingCategoryId: number | null = null;

  editCategoryData = {
    name: '',
    description: '',
  };

  constructor(
    private categoryService: CategoryService,
    private cdr: ChangeDetectorRef,
    private language: LanguageService,
  ) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading = true;
    this.errorMessage = '';

    this.categoryService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error loading categories:', error);
        this.errorMessage = 'Could not load categories. Please try again.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  createCategory(): void {
    const name = this.newCategory.name.trim();
    const description = this.newCategory.description.trim();

    if (!name || !description) {
      this.errorMessage = 'Please enter both the category name and description.';
      this.successMessage = '';
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    this.categoryService.createCategory({ name, description }).subscribe({
      next: (response) => {
        this.newCategory = { name: '', description: '' };
        this.successMessage = response.message || 'Category created successfully!';
        this.errorMessage = '';

        this.cdr.detectChanges();
        this.loadCategories();
      },
      error: (error) => {
        console.error('Error creating category:', error);
        this.errorMessage = error.error?.message || 'Could not create the category.';
        this.cdr.detectChanges();
      },
    });
  }

  deleteCategory(category: Category): void {
    const confirmed = confirm(
      this.language.translate('Are you sure you want to delete "{name}"?', {
        name: category.name,
      }),
    );

    if (!confirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';

    this.categoryService.deleteCategory(category.id).subscribe({
      next: (response) => {
        this.successMessage = response.message || 'Category deleted successfully!';

        this.loadCategories();
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error deleting category:', error);

        this.errorMessage = error.error?.message || 'Could not delete the category.';

        this.cdr.detectChanges();
      },
    });
  }

  startEditing(category: Category): void {
    this.editingCategoryId = category.id;

    this.editCategoryData = {
      name: category.name,
      description: category.description,
    };

    this.errorMessage = '';
    this.successMessage = '';
  }

  cancelEditing(): void {
    this.editingCategoryId = null;

    this.editCategoryData = {
      name: '',
      description: '',
    };

    this.errorMessage = '';
  }

  saveCategory(): void {
    if (this.editingCategoryId === null) {
      return;
    }

    const name = this.editCategoryData.name.trim();
    const description = this.editCategoryData.description.trim();

    if (!name || !description) {
      this.errorMessage = 'Please enter both the category name and description.';
      this.successMessage = '';
      return;
    }

    this.categoryService.updateCategory(this.editingCategoryId, { name, description }).subscribe({
      next: (response) => {
        this.successMessage = response.message || 'Category updated successfully!';

        this.editingCategoryId = null;
        this.editCategoryData = { name: '', description: '' };

        this.loadCategories();
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('Error updating category:', error);

        this.errorMessage = error.error?.message || 'Could not update the category.';

        this.cdr.detectChanges();
      },
    });
  }
}
